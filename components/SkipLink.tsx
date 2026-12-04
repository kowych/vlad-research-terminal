import I18nText from './I18nText';
// First focusable element on every page; hidden until focused (see .skip-link in globals.css).
export default function SkipLink(){return <a className="skip-link" href="#main"><I18nText>{"Skip to content"}</I18nText></a>;}
