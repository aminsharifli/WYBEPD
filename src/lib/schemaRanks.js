const rankStyles = [
  ['Polis Şefi', '#e7b96e'], ['Polis Şefi Yardımcısı', '#d2acdd'], ['Binbaşı', '#ae9be7'],
  ['Yüzbaşı', '#9a9de9'], ['Kıdemli Teğmen', '#909fe2'], ['Teğmen', '#85a5df'],
  ['Kıdemli Dedektif', '#76acdb'], ['Kıdemli Çavuş', '#72b3d5'], ['Dedektif', '#6dbacb'],
  ['Çavuş', '#71bdbc'], ['Çaylak Dedektif', '#75bfaf'], ['Memur Şefi', '#78c0a4'],
  ['Kıdemli Memur III', '#83b99e'], ['Memur II', '#87b0a2'], ['Memur I', '#86a6a9'], ['Cadet', '#8197b1'],
]

export const rankOrder = rankStyles.map(([rank]) => rank)
const rankShades = new Map([...rankStyles, ['Dedektiv I', '#75bfaf'], ['Dedektiv II', '#6dbacb'], ['Dedektiv III', '#76acdb']])

export function defaultRankShade(rank) {
  return rankShades.get(rank) ?? '#8195aa'
}
