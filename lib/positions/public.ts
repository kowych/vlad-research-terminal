import type {DashboardContent} from './contracts';
// Explicit guest projection. Originals, session plans and unknown financial fields stay owner-only.
export function publicPositionContent(content:DashboardContent):DashboardContent {
 const {title,thesis,description,invalidation,horizon,direction,notes,entryPrice,legacyCanvas,reflection}=content;
 return {title,thesis,description,invalidation,horizon,direction,notes,
  ...(entryPrice!==undefined?{entryPrice}:{}),
  ...(legacyCanvas?{legacyCanvas:{src:legacyCanvas.src,width:legacyCanvas.width,height:legacyCanvas.height,label:legacyCanvas.label}}:{}),
  ...(reflection?{reflection:{resultR:reflection.resultR}}:{})} as DashboardContent;
}
