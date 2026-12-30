import type {Model} from '../../../shared/types'

// Separate the shadow from the model materials and the map underneath.
export const unitShadow='drop-shadow(0 1.5px 1.6px rgba(0,5,14,.86))'
const original=new Set<Model>(['drone','base','strike','fighter','glide'])
export const styledUnit=(model:Model)=>!original.has(model)

const alpha=Math.round(255*.30)
const fills:[number,number,number,number][]=[
  [137,201,255,alpha],[255,165,148,alpha],[255,221,158,alpha]
]
export function unitFill(model:Model,side:number|undefined,fallback:[number,number,number,number]){
  return styledUnit(model)?fills[side??1]??fills[2]:fallback
}
