// Route allowlist plus URL parser: no external/protocol-relative/backslash redirects.
export function ownerReturnTo(value:unknown){
 if(typeof value!=='string'||!value.startsWith('/')||value.startsWith('//')||/[\\\u0000-\u001f\u007f]/.test(value))return '/';
 try{const target=new URL(value,'http://owner-return.invalid');
  if(target.origin==='http://owner-return.invalid'&&(/^\/positions(?:\/[a-z0-9-]+)?$/.test(target.pathname)||target.pathname==='/'||target.pathname==='/journal'||target.pathname==='/journal/new'||target.pathname==='/journal/archive'||target.pathname==='/journal/notion'||target.pathname==='/daily'))return target.pathname+target.search+target.hash;
 }catch{/* Unsupported destinations return to Home. */}
 return '/';
}
