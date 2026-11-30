export function navigationSection(path:string){
 if(path==='/calendar'||path.startsWith('/calendar/')||path==='/macro'||path.startsWith('/macro/'))return '/macro';
 if(path==='/positions'||path.startsWith('/positions/')||path==='/journal'||path.startsWith('/journal/'))return '/journal';
 for(const section of ['/daily','/about'])if(path===section||path.startsWith(section+'/'))return section;
 return null;
}
