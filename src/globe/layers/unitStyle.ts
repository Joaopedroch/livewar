import type {Model} from '../../../shared/types'

// Separate the shadow from the model materials and the map underneath.
export const unitShadow='drop-shadow(0 1.5px 1.6px rgba(0,5,14,.86))'
const original=new Set<Model>(['drone','base','strike','fighter','glide'])
export const styledUnit=(model:Model)=>!original.has(model)
