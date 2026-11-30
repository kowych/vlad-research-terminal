export function ideaHeading(article:Element|null|undefined):HTMLElement|null{
 return article?.querySelector<HTMLElement>('[data-idea-heading]')??article?.querySelector<HTMLElement>('h1[tabindex],h2[tabindex]')??null;
}
