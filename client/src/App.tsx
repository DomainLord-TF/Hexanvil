// OmniForge Toolkit — standalone client-side edition.
//
// The page markup in pageHtml.ts and the script in legacy.js are the
// original OmniForge page, preserved as-is, and assets/mlkem.js is the
// bundled ML-KEM-768 library the page ships with. React only mounts the
// markup and runs the original script once; every tool (converter, subnet
// calculators, crypto & steganography) is then computed locally in the
// browser. This edition has no server component.

import { useEffect } from "react";
import "./assets/mlkem.js";
import { initOmniForge } from "./legacy.js";
import { PAGE_HTML } from "./pageHtml";

export function App() {
  useEffect(() => {
    initOmniForge();
  }, []);

  return <div dangerouslySetInnerHTML={{ __html: PAGE_HTML }} />;
}
