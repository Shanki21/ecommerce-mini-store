import * as service from "../services/user.service.js";
import {env} from "../config/env.js";
export async function update(req,res){const user=await service.updateProfile(req.user._id,req.validated.body);res.json({success:true,user});}
export async function password(req,res){await service.changePassword(req.user._id,req.validated.body);res.clearCookie("refreshToken",{httpOnly:true,secure:env.NODE_ENV==="production",sameSite:"lax",path:"/api/auth"});res.json({success:true,message:"Password updated"});}
