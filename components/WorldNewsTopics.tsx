
import I18nText from "@/components/I18nText";
import type { WorldArticle, WorldTopic } from '@/lib/news/world';
import { safeNewsUrl } from '@/lib/news/context';
import styles from './NewsTimeline.module.css';

export default function WorldNewsTopics({ topics }: { topics: WorldTopic[] }) {
  return <div className={styles.worldTopics}>
    {topics.map(topic => <article key={topic.id} className={styles.row}>
      <div className={styles.assetTags}>
        <span className={styles.worldTag}><I18nText>{"World context"}</I18nText></span>
        {topic.countryMentions.map(country => <span className={styles.worldTag} key={country}><I18nText>{country}</I18nText></span>)}
      </div>
      <h3>{topic.articles.length === 1 && safeNewsUrl(topic.articles[0].url)
        ? <a href={topic.articles[0].url} target="_blank" rel="noreferrer"><I18nText>{topic.title}</I18nText><I18nText>{" ↗"}</I18nText></a>
        : topic.title}</h3>
      {topic.articles.length > 1
        ? <details className={styles.details}>
            <summary><I18nText>{topic.articles.length}</I18nText><I18nText>{" reports · asset impact unconfirmed"}</I18nText></summary>
            {topic.articles.map(article => <Report key={article.id} article={article} />)}
          </details>
        : <Report article={topic.articles[0]} showTitle={false} />}
    </article>)}
  </div>;
}

function Report({ article, showTitle = true }: { article: WorldArticle; showTitle?: boolean }) {
  const timestamp = new Date(article.publishedAt ?? article.knownAt).toLocaleString('en-GB', { timeZone: 'Europe/Warsaw' });
  return <div className={styles.source}>
    {showTitle && (safeNewsUrl(article.url)
      ? <a href={article.url} target="_blank" rel="noreferrer">{article.title}<I18nText>{" ↗"}</I18nText></a>
      : <p>{article.title}</p>)}
    {article.summary && <p>{article.summary}</p>}
    <p className={styles.meta}><I18nText>{article.source}</I18nText><I18nText>{" · "}</I18nText><I18nText>{article.publishedAt ? 'Published' : 'Publication time unknown · saved'}</I18nText> <I18nText>{timestamp}</I18nText><I18nText>{" Warsaw"}</I18nText></p>
  </div>;
}
