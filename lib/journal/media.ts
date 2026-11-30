import legacyApprovedHashes from '../../public-site/media-allowlist.json';
import type {DemoImage} from './model';
// Grandfather only existing images without an explicit decision. Every newly
// saved upload receives its own decision, including an explicit default denial.
export function imagePublicationAllowed(image:DemoImage,sha256:string){
 return image.publication ? image.publication.approved===true&&image.publication.sha256===sha256 : (legacyApprovedHashes as string[]).includes(sha256);
}
