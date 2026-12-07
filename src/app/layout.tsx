import './globals.css';
import '@fontsource-variable/inter';
import '@fontsource-variable/bricolage-grotesque';
import './workspace-theme.css';
import {WorkspaceProvider} from '@/lib/workspace';
export const metadata={title:'OrthoVIBE · Clinician workspace',description:'GUTS synthetic virtual ward'};
export default function Layout({children}:{children:React.ReactNode}){return <html lang="en"><body><WorkspaceProvider>{children}</WorkspaceProvider></body></html>}

