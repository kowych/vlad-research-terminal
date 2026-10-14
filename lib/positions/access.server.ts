import "server-only";
import {PositionError} from './contracts';
import {isOwner,requireOwnerOrigin,requestOwnerToken,validOwnerToken} from './owner.server';
export async function positionsEnabled(){return process.env.POSITIONS_WRITES_ENABLED!=='0'&&await isOwner();}
export async function requirePositionWrite(request:Request){requireOwnerOrigin(request);if(process.env.POSITIONS_WRITES_ENABLED==='0'||!await validOwnerToken(requestOwnerToken(request)))throw new PositionError(403,'Owner login required.');}
export async function boundedBody(request:Request,max=65536){
 const reader=request.body?.getReader();if(!reader)throw new PositionError(400,'Missing request body');const chunks:Uint8Array[]=[];let size=0;
 try{while(true){const {value,done}=await reader.read();if(done)break;size+=value.byteLength;if(size>max){await reader.cancel();throw new PositionError(413,'Request too large');}chunks.push(value);}}finally{reader.releaseLock();}
 return Buffer.concat(chunks);
}
export async function positionJson(request:Request){try{const input=JSON.parse((await boundedBody(request)).toString());if(!input||typeof input!=='object'||Array.isArray(input))throw Error();return input as Record<string,unknown>;}catch(error){if(error instanceof PositionError)throw error;throw new PositionError(400,'Invalid JSON body');}}
export function positionFailure(error:unknown){return Response.json({message:error instanceof PositionError?error.message:'Dashboard data is temporarily unavailable.'},{status:error instanceof PositionError?error.status:503,headers:{'Cache-Control':'no-store'}});}
