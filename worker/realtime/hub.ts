import type {Env} from '../env'
export type Notice={kind:'data';checked:number;ids:string[];eventIds?:string[];articleIds?:string[]}|{kind:'hello';at:number}
export class StreamHub {
  constructor(private state:DurableObjectState){
    state.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping','pong'))
  }
  async fetch(req:Request){
    const path=new URL(req.url).pathname
    if(req.method==='POST'&&path==='/notice'){
      const data=await req.text()
      for(const client of this.state.getWebSockets()){
        try{client.send(data)}catch{client.close(1011,'Reconnect')}
      }
      return new Response(null,{status:204})
    }
    if(path!=='/connect'||req.headers.get('upgrade')?.toLowerCase()!=='websocket')return new Response('WebSocket required',{status:426})
    const [client,server]=Object.values(new WebSocketPair())
    this.state.acceptWebSocket(server)
    server.send(JSON.stringify({kind:'hello',at:Date.now()}))
    return new Response(null,{status:101,webSocket:client})
  }
  webSocketMessage(ws:WebSocket,data:string|ArrayBuffer){
    if(data==='ping'){ws.send('pong');return}
    ws.close(1008,'Read-only stream')
  }
  webSocketClose(socket:WebSocket,code:number,reason:string){if(socket.readyState<2)socket.close(code===1000?code:1000,reason)}
  webSocketError(socket:WebSocket){socket.close(1011,'Reconnect')}
}
export const hub=(env:Env)=>env.STREAM.get(env.STREAM.idFromName('global'))
export async function publish(env:Env,notice:Notice){
  const res=await hub(env).fetch('https://stream/notice',{method:'POST',body:JSON.stringify(notice)})
  if(!res.ok)throw new Error('Stream update unavailable')
}
