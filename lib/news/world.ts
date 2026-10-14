export type WorldArticle={id:string;title:string;summary:string|null;url:string;source:string;publishedAt:string|null;knownAt:string;countryMentions:string[]};
export type WorldTopic={id:string;title:string;countryMentions:string[];articles:WorldArticle[]};
const frenchSchool=(a:WorldArticle)=>/\b(?:france|french|paris|marseille)\b/i.test(a.title+' '+(a.summary??''))&&/\b(?:school|student|pupil)\w*\b/i.test(a.title+' '+(a.summary??''))&&/\b(?:protest|riot|clash|tear gas|grenade)\w*\b/i.test(a.title+' '+(a.summary??''));
// Topic navigation does not merge occurrences/claims or independent sources.
export function worldTopics(articles:WorldArticle[]):WorldTopic[]{
 const groups=new Map<string,WorldTopic>();
 for(const article of articles){
  const school=frenchSchool(article),key=school?'france-school-protests':article.id;
  const group=groups.get(key)??{id:key,title:school?'France · School protests':article.title,countryMentions:article.countryMentions,articles:[]};
  if(!group.articles.some(a=>a.id===article.id))group.articles.push(article);
  groups.set(key,group);
 }
 return [...groups.values()].sort((a,b)=>(b.articles[0].publishedAt??b.articles[0].knownAt).localeCompare(a.articles[0].publishedAt??a.articles[0].knownAt));
}
