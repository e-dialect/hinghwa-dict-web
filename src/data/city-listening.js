const syllables = [
  ['cai2', '声母对照', '听清 c 的起音，再和 zai2 比。'],
  ['zai2', '声母对照', '韵母和声调与 cai2 相同，比较起音。'],
  ['soe4', '声母对照', '留意开头是否容易听成 doe4。'],
  ['doe4', '声母对照', '韵母和声调与 soe4 相同，比较起音。'],
  ['zoe5', '韵母', '听中间的元音。'],
  ['pa4', '声母', '听 p 的起音。'],
  ['tong4', '声调与清晰度', '分别听声调和音节是否清楚。'],
  ['gi4', '声调', '和其他第四声对照。'],
  ['zi4', '声调', '和其他第四声对照。'],
  ['tui5', '声调', '和其他第五声对照。'],
  ['corng5', '声调', '和其他第五声对照。']
].map(([text, focus, hint]) => ({ id: text, label: text, notation: 'pinyins', text, focus, hint }))

export const CITY_LISTENING_SAMPLES = [
  ...syllables,
  {
    id: 'seven-tones',
    label: '七声调对照',
    notation: 'pinyins',
    text: 'di1 di2 di3 di4 di5 dih6 dih7',
    focus: '声调',
    hint: '按 1 到 7 声依次听。若某一声不对，请在备注写出编号。'
  },
  {
    id: 'rain',
    label: '今旦落雨。',
    notation: 'words',
    text: '今旦落雨。',
    focus: '连读变调',
    hint: '分别播放逐字和连读，听各字的调值、整句节奏和停顿。'
  },
  {
    id: 'tofu',
    label: '豆腐好食。',
    notation: 'words',
    text: '豆腐好食。',
    focus: '连读变调',
    hint: '比较两版的衔接，听哪个更像平常说话。'
  }
]
