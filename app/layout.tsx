import type {Metadata} from 'next';
import './globals.css';
export const metadata:Metadata={title:'Senda · Autorizaciones scouts',description:'Actividades, autorizaciones e imágenes para asociaciones scouts de Andalucía. Firma desde el móvil o el ordenador.',robots:{index:false,follow:false},icons:{icon:'/favicon.svg',shortcut:'/favicon.svg'},other:{referrer:'no-referrer'}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="es"><body>{children}</body></html>;}
