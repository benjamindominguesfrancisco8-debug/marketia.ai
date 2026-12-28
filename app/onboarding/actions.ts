"use server";
import { z } from "zod";
import { redirect } from "next/navigation";
import { requireAuthenticatedUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const schema=z.object({
 businessName:z.string().trim().min(2).max(120),
 segment:z.string().trim().min(2).max(100),
 companySize:z.enum(["solo","micro","small","medium","large"]),
 audience:z.string().trim().min(10).max(1200),
 mainGoal:z.enum(["more_sales","brand_awareness","leads","retention","organization","other"]),
 mainChallenge:z.string().trim().min(10).max(1200)
});
export type OnboardingState={error?:string};
export async function createOrganizationAction(_previous:OnboardingState,formData:FormData):Promise<OnboardingState>{
 await requireAuthenticatedUser();
 const parsed=schema.safeParse({
  businessName:formData.get("businessName"),segment:formData.get("segment"),companySize:formData.get("companySize"),
  audience:formData.get("audience"),mainGoal:formData.get("mainGoal"),mainChallenge:formData.get("mainChallenge")
 });
 if(!parsed.success)return {error:"Confira os campos. Algumas respostas estão incompletas."};
 const supabase=await createClient();
 const {error}=await supabase.rpc("complete_onboarding",{
  p_name:parsed.data.businessName,p_segment:parsed.data.segment,p_company_size:parsed.data.companySize,
  p_target_audience:parsed.data.audience,p_primary_goal:parsed.data.mainGoal,p_main_challenge:parsed.data.mainChallenge
 });
 if(error){console.error("complete_onboarding failed",error.message);return {error:"Não foi possível salvar o cadastro. Confira se a migração do banco foi executada e tente novamente."};}
 redirect("/dashboard");
}
