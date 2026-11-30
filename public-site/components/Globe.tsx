"use client";
import MacroGlobe from '@/components/MacroGlobe';
import typeface from '../public/fonts/droid-sans.typeface.json';

// The public globe needs Cyrillic glyphs; the local application's default stays unchanged.
export default function PublicGlobe(){return <MacroGlobe labelTypeFace={typeface}/>;}
