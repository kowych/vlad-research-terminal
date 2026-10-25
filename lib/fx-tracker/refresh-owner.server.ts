import 'server-only';
import {requireOwnerOrigin,requestOwnerToken,validOwnerToken} from '../positions/owner.server';
export async function ownerRefreshAllowed(request:Request){
 try{
  requireOwnerOrigin(request);
  return process.env.FX_TRACKER_REFRESH_ENABLED==='1'&&await validOwnerToken(requestOwnerToken(request));
 }catch{return false;}
}
