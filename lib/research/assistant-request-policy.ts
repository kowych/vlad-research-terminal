// Server-owned feature policy. Caller-supplied context.limit is diagnostic only.
export const ASSISTANT_REQUEST_MAX_BYTES=262144;
export const DAILY_SOL_REQUEST_MAX_BYTES=524288;
export function assistantRequestLimit(feature:string,model:string){
 return feature==='daily-ai-v1'&&model==='gpt-6.1-sol'?DAILY_SOL_REQUEST_MAX_BYTES:ASSISTANT_REQUEST_MAX_BYTES;
}
export function assistantRequestWire(feature:string,body:{model:string}){
 const serialized=JSON.stringify(body),wireBytes=Buffer.byteLength(serialized,'utf8'),limit=assistantRequestLimit(feature,body.model);
 if(wireBytes>limit)throw Object.assign(Error('snapshot-request-too-large'),{bodyBytes:wireBytes,limit});
 return {serialized,wireBytes,limit};
}
