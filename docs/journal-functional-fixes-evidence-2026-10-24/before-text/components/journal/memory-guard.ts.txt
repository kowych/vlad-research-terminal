// Pure guard binding: one asynchronous in-page confirmation, no storage or APIs.
export type MemoryGuardEnvironment={
 before:(handler:(event:{preventDefault:()=>void;returnValue:string})=>void)=>()=>void;
 links:(handler:(destination:string)=>void)=>()=>void;
 traversals:(handler:(event:{preventDefault:()=>void;resume:()=>void})=>void)=>()=>void;
 confirm:(decide:(allow:boolean)=>void)=>void;navigate:(destination:string)=>void;
};
export function bindMemoryGuard(env:MemoryGuardEnvironment){
 let leaving=false,asking=false;
 function ask(action:()=>void){if(asking)return;asking=true;env.confirm(allow=>{asking=false;if(!allow)return;leaving=true;action();});}
 const offBefore=env.before(event=>{if(leaving)return;event.preventDefault();event.returnValue=' ';});
 const offLinks=env.links(destination=>ask(()=>env.navigate(destination)));
 const offTraverse=env.traversals(event=>{if(leaving)return;event.preventDefault();ask(event.resume);});
 return ()=>{offBefore();offLinks();offTraverse();};
}
