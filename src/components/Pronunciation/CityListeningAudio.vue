<template>
  <section class="clip" :aria-label="label">
    <div class="clip-title">
      <strong>{{ label }}</strong>
      <button type="button" :disabled="loading" @click="synthesize">
        {{ loading ? '合成中…' : (result || error ? '重新合成' : '试听') }}
      </button>
    </div>
    <p v-if="error" class="error" role="alert">{{ error }}</p>
    <template v-if="result">
      <audio
        ref="player"
        :aria-label="label + '音频'"
        :src="result.url"
        controls
        preload="metadata"
        @error="playbackFailed"
        @playing="$emit('played', { ipa: result.ipa, version: result.version })"
      />
      <p class="ipa">{{ result.ipa }}</p>
    </template>
  </section>
</template>

<script>
import { BASE_URL } from '@/consts/urls'

const versionPattern = /^[a-f0-9]{64}$/

function feedbackVersion (header, path) {
  if (versionPattern.test(header)) return header
  // V1 playback tickets include the model SHA. Read it as feedback metadata when CORS hides the response header.
  try {
    const encoded = path.split('/').pop().split(':')[0]
    const payload = JSON.parse(atob(encoded.replace(/-/g, '+').replace(/_/g, '/')))
    return versionPattern.test(payload.version) ? payload.version : null
  } catch {
    return null
  }
}

export default {
  name: 'CityListeningAudio',
  props: {
    sample: { type: Object, required: true },
    variant: { type: String, required: true },
    label: { type: String, required: true }
  },
  data () {
    return { loading: false, result: null, error: '', controller: null }
  },
  beforeDestroy () {
    if (this.controller) this.controller.abort()
  },
  methods: {
    async synthesize () {
      const controller = new AbortController()
      this.controller = controller
      this.loading = true
      this.error = ''
      this.result = null
      try {
        const { data, headers } = await this.$axios.get('/pronunciation/combine', {
          params: { [this.sample.notation]: this.sample.text, style: this.variant },
          timeout: 12000,
          signal: controller.signal
        })
        if (controller.signal.aborted) return
        const url = new URL(data.url || '', BASE_URL)
        if (url.origin !== BASE_URL || !url.pathname.startsWith('/pronunciation/city-audio/') || !data.ipa) {
          this.error = '当前账号未获得城里话合成结果。请确认登录的是测试站管理员账号。'
          return
        }
        this.result = {
          url: url.href,
          ipa: data.ipa,
          version: feedbackVersion(headers['x-hinghwa-tts-version'], url.pathname)
        }
        await this.$nextTick()
        if (this.$refs.player) this.$refs.player.play().catch(() => {})
      } catch (err) {
        if (controller.signal.aborted) return
        const reply = err.response?.data
        const missing = Array.isArray(reply?.missing) ? reply.missing.filter(item => typeof item === 'string') : []
        this.error = [
          reply?.msg || '合成失败，请重试。',
          missing.length ? '未收录 ' + missing.join('、') : ''
        ].filter(Boolean).join(' ')
      } finally {
        this.loading = false
      }
    },
    playbackFailed () {
      this.error = '音频未能播放。请重新合成以刷新试听链接。'
    },
    pause () {
      if (this.$refs.player) this.$refs.player.pause()
    }
  }
}
</script>

<style scoped>
.clip {
  border: 1px solid #d7e2e1;
  border-radius: 12px;
  padding: 14px;
  overflow-wrap: anywhere;
}
.clip-title {
  align-items: center;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: space-between;
}
button {
  background: #086458;
  border: 0;
  border-radius: 8px;
  color: white;
  cursor: pointer;
  padding: 8px 13px;
}
button:disabled { cursor: wait; opacity: .65; }
audio { display: block; margin-top: 12px; width: 100%; }
.ipa { color: #445b59; font-family: monospace; margin: 8px 0 0; }
.error { color: #9c302c; margin: 10px 0 0; }
</style>
