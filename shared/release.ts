// The only public objects in the release prefix are Vite's immutable files.
const types:Record<string,string>={js:'text/javascript',mjs:'text/javascript',css:'text/css',wasm:'application/wasm'}
export function releaseAsset(file:string){
  const match=/^[a-zA-Z0-9._-]{1,128}-[a-zA-Z0-9_-]{8}\.(css|js|mjs|wasm)$/.exec(file)
  if(match&&!file.includes('..'))return {key:'web/assets/'+file,contentType:types[match[1]]}
}
