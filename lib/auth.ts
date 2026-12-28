import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function getAuthenticatedUser(){
 if(!process.env.NEXT_PUBLIC_SUPABASE_URL||!process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)return null;
 const supabase=await createClient();
 const {data,error}=await supabase.auth.getClaims();
 if(error||!data?.claims?.sub)return null;
 return {id:data.claims.sub,email:typeof data.claims.email==="string"?data.claims.email:""};
}
export async function requireAuthenticatedUser(){
 const user=await getAuthenticatedUser();
 if(!user)redirect("/login");
 return user;
}
