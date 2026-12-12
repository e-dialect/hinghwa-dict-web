<template>
  <div class="listening">
    <header class="listening-heading">
      <div>
        <h1>莆田城里话听评</h1>
        <p>先听，再按你平时听到的城里话判断。标出不自然的部分，能听出像哪个音也可以写下来。</p>
      </div>
      <button v-if="canPreview" type="button" :disabled="!recordCount" @click="exportFeedback">导出反馈</button>
    </header>

    <section v-if="!loggedIn" class="panel gate" aria-label="登录试听">
      <h2>登录测试站后试听</h2>
      <p>请用测试站管理员账号。登录后会直接回到这里。</p>
      <router-link class="primary" :to="{ name: 'Login', query: { returnTo: 'city-listening' } }">登录并返回听评</router-link>
    </section>
    <section v-else-if="!canPreview" class="panel gate" aria-label="试听权限">
      <h2>{{ accountLoading ? '正在读取账号权限' : '当前账号没有试听权限' }}</h2>
      <p v-if="!accountLoading">请换用测试站管理员账号。</p>
    </section>

    <div v-else class="workspace">
      <aside class="panel question-list" aria-label="选择试听题">
        <div class="question-head">
          <h2>预设听评</h2>
          <span class="summary">{{ presetCount }} / {{ samples.length }} 已保存</span>
        </div>
        <ol>
          <li v-for="(sample, index) in samples" :key="sample.id">
            <button
              type="button"
              :aria-current="mode === 'preset' && sampleIndex === index ? 'step' : null"
              @click="selectSample(index)"
            >
              <span>{{ sample.label }} <small>{{ sample.focus }}</small></span>
              <span v-if="records[sample.id]" class="done" aria-label="已保存">✓</span>
            </button>
          </li>
        </ol>
        <button type="button" class="custom-link" :aria-pressed="mode === 'custom'" @click="openCustom">自定义试听</button>
      </aside>

      <section class="panel listening-card" aria-label="试听与反馈">
        <form v-if="mode === 'custom'" class="custom-form" @submit.prevent="prepareCustom">
          <h2>自定义试听</h2>
          <label for="city-notation">输入类型</label>
          <select id="city-notation" v-model="notation">
            <option value="words">汉字</option>
            <option value="pinyins">兴化拼音</option>
            <option value="ipas">IPA</option>
          </select>
          <label for="city-text">要合成的内容</label>
          <textarea id="city-text" v-model="input" :placeholder="example" maxlength="256" rows="2" required />
          <a v-if="notation === 'pinyins'" href="https://hinghwa.cn/pinyin" target="_blank" rel="noopener noreferrer">查看兴化拼音方案</a>
          <button type="submit" :disabled="!input.trim()">准备试听</button>
        </form>

        <template v-if="activeSample">
          <div class="sample-heading">
            <h2 v-if="mode === 'preset'" ref="currentSample" tabindex="-1">{{ activeSample.label }}</h2>
            <p v-if="mode === 'preset'">{{ activeSample.hint }}</p>
            <p v-if="mode === 'custom'"><strong>本次试听</strong> {{ activeSample.text }}</p>
            <p v-if="activeSample.id === 'seven-tones'" class="tone-series">{{ activeSample.text }}</p>
          </div>
          <div class="players">
            <city-listening-audio
              v-for="variant in variants"
              ref="clips"
              :key="activeSample.id + variant.id"
              :sample="activeSample"
              :variant="variant.id"
              :label="variant.label"
              @played="recordPlay(variant.id, $event)"
            />
          </div>

          <form class="feedback" @submit.prevent="save">
            <h3>这题听起来怎么样？</h3>
            <p v-if="!heard" class="quiet">先播放一个版本，再记录判断。</p>
            <fieldset :disabled="!heard">
              <legend>整体判断</legend>
              <label v-for="option in judgements" :key="option.id" class="choice">
                <input v-model="verdict" type="radio" name="verdict" :value="option.id"> {{ option.label }}
              </label>
            </fieldset>
            <fieldset v-if="verdict === 'needs-work' || verdict === 'unsure'">
              <legend>哪里需要再听或调整？</legend>
              <label v-for="reason in reasons" :key="reason" class="choice">
                <input v-model="issues" type="checkbox" :value="reason"> {{ reason }}
              </label>
            </fieldset>
            <fieldset v-if="activeSample.notation === 'words' && played.citation && played.connected">
              <legend>哪一版更自然？</legend>
              <label v-for="option in comparisons" :key="option.id" class="choice">
                <input v-model="preference" type="radio" name="preference" :value="option.id"> {{ option.label }}
              </label>
            </fieldset>
            <label for="city-notes">备注</label>
            <textarea
              id="city-notes"
              v-model="notes"
              placeholder="例如 soe4 的声母听成 doe4，或第二个字的调值不对"
              maxlength="1000"
              rows="2"
            />
            <div class="form-actions">
              <button class="primary" type="submit" :disabled="!heard || !verdict">{{ saveLabel }}</button>
              <button v-if="mode === 'preset'" type="button" :disabled="sampleIndex === 0" @click="selectSample(sampleIndex - 1)">上一题</button>
              <button v-if="mode === 'preset'" type="button" :disabled="sampleIndex === samples.length - 1" @click="selectSample(sampleIndex + 1)">下一题</button>
            </div>
          </form>
        </template>
        <p v-if="notice" role="status" class="notice">{{ notice }}</p>
      </section>
    </div>
  </div>
</template>

<script>
import CityListeningAudio from '@/components/Pronunciation/CityListeningAudio.vue'
import { CITY_LISTENING_SAMPLES } from '@/data/city-listening'

const judgements = [
  { id: 'fits', label: '合适' },
  { id: 'needs-work', label: '需调整' },
  { id: 'unsure', label: '听不准' }
]
const comparisons = [
  { id: 'citation', label: '逐字更自然' },
  { id: 'connected', label: '连读更自然' },
  { id: 'equal', label: '差不多' },
  { id: 'unsure', label: '听不准' }
]
const storagePrefix = 'hinghwa.city-listening.v1.'

export default {
  name: 'CityListening',
  components: { CityListeningAudio },
  data () {
    return {
      samples: CITY_LISTENING_SAMPLES,
      judgements,
      comparisons,
      reasons: ['声母', '韵母', '声调', '清晰度', '节奏或停顿', '连读变调'],
      mode: 'preset',
      sampleIndex: 0,
      notation: 'words',
      input: '',
      customSample: null,
      records: {},
      played: {},
      verdict: '',
      issues: [],
      preference: '',
      notes: '',
      notice: ''
    }
  },
  computed: {
    loggedIn () { return this.$store.getters.loginStatus },
    accountLoading () { return this.$store.getters.drawerLoading },
    canPreview () {
      const user = this.$store.getters.user
      return this.loggedIn && (user.is_admin === true || user.is_staff === true)
    },
    storageKey () {
      return this.canPreview ? storagePrefix + this.$store.getters.user.id : null
    },
    activeSample () {
      return this.mode === 'preset' ? this.samples[this.sampleIndex] : this.customSample
    },
    variants () {
      if (this.activeSample.notation !== 'words') return [{ id: 'citation', label: '读音' }]
      return [{ id: 'citation', label: '逐字' }, { id: 'connected', label: '连读' }]
    },
    heard () { return Object.keys(this.played).length > 0 },
    presetCount () { return this.samples.filter(sample => !!this.records[sample.id]).length },
    recordCount () { return Object.keys(this.records).length },
    saveLabel () {
      return this.mode === 'preset' && this.sampleIndex < this.samples.length - 1 ? '保存并下一题' : '保存反馈'
    },
    example () {
      return { words: '今旦落雨。', pinyins: 'cai2 soe4', ipas: 'tsʰai¹³ ɬø⁴²' }[this.notation]
    }
  },
  watch: {
    storageKey: {
      immediate: true,
      handler () {
        this.records = this.readRecords()
        const next = this.samples.findIndex(sample => !this.records[sample.id])
        this.selectSample(next === -1 ? 0 : next, false)
      }
    }
  },
  methods: {
    readRecords () {
      if (!this.storageKey) return {}
      try {
        const saved = JSON.parse(localStorage.getItem(this.storageKey))
        return saved && typeof saved === 'object' && !Array.isArray(saved) ? saved : {}
      } catch {
        return {}
      }
    },
    restoreForm () {
      const saved = this.activeSample ? this.records[this.activeSample.id] : null
      this.played = { ...saved?.playbacks }
      this.verdict = saved?.verdict || ''
      this.preference = saved?.preference || ''
      this.issues = [...(saved?.issues || [])]
      this.notes = saved?.notes || ''
      this.notice = ''
    },
    selectSample (index, focus = true) {
      this.mode = 'preset'
      this.sampleIndex = index
      this.restoreForm()
      if (focus) this.$nextTick(() => this.$refs.currentSample?.focus())
    },
    openCustom () {
      this.mode = 'custom'
      this.restoreForm()
    },
    prepareCustom () {
      const text = this.input.trim()
      if (!text) return
      this.customSample = {
        id: 'custom:' + this.notation + ':' + text,
        notation: this.notation,
        text
      }
      this.restoreForm()
    },
    recordPlay (variant, playback) {
      this.$set(this.played, variant, playback)
      for (const clip of this.$refs.clips) {
        if (clip.variant !== variant) clip.pause()
      }
    },
    save () {
      if (!this.storageKey || !this.activeSample || !this.heard || !this.verdict) return
      const { id, notation, text } = this.activeSample
      const feedback = {
        sample: id,
        notation,
        text,
        verdict: this.verdict,
        issues: this.verdict === 'fits' ? [] : [...this.issues],
        preference: this.preference || null,
        notes: this.notes.trim(),
        playbacks: { ...this.played },
        savedAt: new Date().toISOString()
      }
      this.records = { ...this.records, ...this.readRecords(), [id]: feedback }
      let notice = '反馈已保存在本浏览器，可导出分享。'
      try {
        localStorage.setItem(this.storageKey, JSON.stringify(this.records))
      } catch {
        notice = '浏览器无法保存到本地，请先导出本次反馈。'
      }
      if (this.mode === 'preset' && this.sampleIndex < this.samples.length - 1) this.selectSample(this.sampleIndex + 1)
      this.notice = notice
    },
    exportFeedback () {
      const blob = new Blob([JSON.stringify({
        schema: 'hinghwa.city-listening.v1',
        exportedAt: new Date().toISOString(),
        feedback: Object.values(this.records)
      }, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = '城里话听评.json'
      document.body.appendChild(link)
      link.click()
      link.remove()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    }
  }
}
</script>

<style scoped>
.listening { color: #17332e; margin: 0 auto; max-width: 1120px; padding: 22px 20px 40px; }
.listening-heading { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 24px; justify-content: space-between; margin-bottom: 20px; }
.listening-heading h1 { color: #153c35; font-size: clamp(25px, 4vw, 38px); font-weight: 750; margin: 0 0 8px; }
.listening-heading p, .sample-heading p { color: #405b55; margin: 0; }
.workspace { align-items: start; display: grid; gap: 18px; grid-template-columns: minmax(225px, 280px) minmax(0, 1fr); }
.panel { background: white; border: 1px solid #d6e2df; border-radius: 14px; padding: 19px; }
.gate { max-width: 580px; }
.question-head { align-items: baseline; display: flex; justify-content: space-between; gap: 8px; }
.question-head h2, .sample-heading h2, .custom-form h2 { margin: 0; }
.summary, .quiet { color: #4e625d; font-size: 13px; }
.question-list ol { list-style: none; margin: 10px 0 14px; padding: 0; }
.question-list li { margin: 0 0 2px; padding: 0; }
.question-list li button {
  background: transparent;
  border-color: transparent;
  display: flex;
  gap: 6px;
  justify-content: space-between;
  text-align: left;
  width: 100%;
}
.question-list li button[aria-current="step"] { background: #e6f4ef; border-color: #9acfc2; font-weight: 700; }
.question-list small { color: #536963; display: inline-block; font-weight: 400; margin-left: 5px; }
.done { color: #086458; }
.custom-link { width: 100%; }
.custom-link[aria-pressed="true"] { background: #e6f4ef; }
.players { display: grid; gap: 10px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 225px), 1fr)); margin-top: 14px; }
.sample-heading h2 { font-size: 26px; overflow-wrap: anywhere; }
.tone-series { font-family: monospace; padding-top: 5px; }
.feedback { border-top: 1px solid #dce6e3; margin-top: 20px; padding-top: 16px; }
.feedback h3 { font-size: 19px; font-weight: 700; margin-bottom: 6px; }
fieldset { border: 0; margin: 0 0 12px; min-width: 0; padding: 0; }
legend { border: 0; color: #17332e; font-size: 14px; font-weight: 650; margin: 0 0 5px; }
.choice { display: inline-flex; align-items: center; gap: 5px; margin: 0 14px 7px 0; min-height: 28px; }
input { accent-color: #086458; }
textarea, select {
  background: #fcfefd;
  border: 1px solid #bacfca;
  border-radius: 8px;
  color: inherit;
  display: block;
  margin: 5px 0 10px;
  padding: 9px 11px;
  width: 100%;
}
textarea { resize: vertical; }
.custom-form { border-bottom: 1px solid #dce6e3; margin-bottom: 16px; padding-bottom: 16px; }
.custom-form select { max-width: 220px; }
.custom-form a { margin-right: 12px; }
.form-actions { display: flex; flex-wrap: wrap; gap: 8px; }
button, .primary {
  background: #fff;
  border: 1px solid #b8cdc7;
  border-radius: 8px;
  color: #17413a;
  cursor: pointer;
  display: inline-block;
  padding: 7px 11px;
}
.primary { background: #086458; border-color: #086458; color: white; }
.primary:hover { background: #074e45; color: white; }
button:disabled { cursor: default; opacity: .52; }
button:focus-visible, a:focus-visible, textarea:focus-visible, select:focus-visible { outline: 2px solid #16786b; outline-offset: 2px; }
.notice { color: #13574b; margin: 14px 0 0; }
@media (max-width: 720px) {
  .listening { padding: 12px 8px 28px; }
  .workspace { grid-template-columns: minmax(0, 1fr); }
  .panel { padding: 13px; width: 100%; }
  .question-list ol { display: grid; gap: 3px; grid-template-columns: 1fr 1fr; max-height: 135px; overflow: auto; }
}
</style>
