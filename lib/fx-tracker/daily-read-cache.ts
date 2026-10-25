// One public snapshot and one in-flight calculation per process. No stale-on-error.
export class DailyReadCache<T>{
 private entry?:{key:string;value:T;until:number};
 private flight?:Promise<void>;
 // Nonmutating inspection also accepts an instance retained across Next dev HMR.
 // It neither extends the deadline nor promotes an expired/different-source value.
 static inspect<T>(cache:DailyReadCache<T>,key:string){
  const entry=cache.entry;return {value:entry?.value,expired:!!entry&&cache.clock()>=entry.until,fresh:!!entry&&entry.key===key&&cache.clock()<entry.until};
 }
 constructor(private load:()=>Promise<T>,private expires:(value:T)=>number,private clock=Date.now){}
 async read(key:string,force=false,sourceExpiry=Infinity):Promise<{value:T;state:'hit'|'miss'}>{
  if(!force&&this.entry?.key===key&&this.clock()<this.entry.until)return {value:this.entry.value,state:'hit'};
  if(this.flight){await this.flight;return this.read(key,false,sourceExpiry);}
  let value:T|undefined;
  const flight=(async()=>{value=await this.load();this.entry={key,value,until:Math.min(this.expires(value),sourceExpiry)};})();
  this.flight=flight;
  try{await flight;return {value:value!,state:'miss'};}finally{if(this.flight===flight)this.flight=undefined;}
 }
}
