export const number=(n:number)=>n.toLocaleString('en-US')
export const many=(n:number,word:string)=>number(n)+' '+word+(n===1?'':'s')
