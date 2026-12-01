import { env } from 'cloudflare:workers';
import { handleApi } from '../../lib/server';
export const dynamic = 'force-dynamic';
export async function POST(request:Request) {return handleApi(request,env);}
export async function GET() {return Response.json({ok:false,error:'Usa el formulario de la aplicación.'},{status:405,headers:{'Allow':'POST','Cache-Control':'no-store'}});}
