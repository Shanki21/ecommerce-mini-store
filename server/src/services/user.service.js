import bcrypt from "bcrypt";
import User from "../models/User.js";
import {publicUser} from "./auth.service.js";
import AppError from "../utils/AppError.js";
export async function updateProfile(userId,data){
 const user=await User.findOneAndUpdate({_id:userId,isActive:true},{$set:data},{returnDocument:"after",runValidators:true});
 if(!user)throw new AppError("Account unavailable",404);
 return publicUser(user);
}
export async function changePassword(userId,{currentPassword,newPassword}){
 const user=await User.findOne({_id:userId,isActive:true}).select("+passwordHash");
 if(!user||!(await bcrypt.compare(currentPassword,user.passwordHash)))throw new AppError("Current password is incorrect",400);
 const passwordHash=await bcrypt.hash(newPassword,12);
 await User.updateOne({_id:userId,passwordHash:user.passwordHash},{$set:{passwordHash,refreshTokenHash:null,refreshTokenExpiresAt:null}});
 // Existing short-lived access tokens expire normally; refresh is revoked.
}
