import {Router} from "express";
import multer from "multer";
import {v2 as cloudinary} from "cloudinary";
import {requireAuth,requireAdmin} from "../middlewares/auth.js";
import AppError from "../utils/AppError.js";
import {env} from "../config/env.js";
const router=Router();
// Uploads stay in memory briefly; no local production disk is needed.
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:5*1024*1024,files:1},fileFilter(req,file,cb){
 if(!["image/jpeg","image/png","image/webp"].includes(file.mimetype))return cb(new AppError("JPEG, PNG or WebP required",400));
 cb(null,true);
}});
router.post("/image",requireAuth,requireAdmin,upload.single("image"),async(req,res)=>{
 if(!req.file)throw new AppError("Image required",400);
 if(!env.CLOUDINARY_CLOUD_NAME||!env.CLOUDINARY_API_KEY||!env.CLOUDINARY_API_SECRET)throw new AppError("Image storage not configured",503);
 cloudinary.config({cloud_name:env.CLOUDINARY_CLOUD_NAME,api_key:env.CLOUDINARY_API_KEY,api_secret:env.CLOUDINARY_API_SECRET,secure:true});
 const result=await new Promise((resolve,reject)=>{
  cloudinary.uploader.upload_stream({resource_type:"image",folder:"mini-store",allowed_formats:["jpg","jpeg","png","webp"]},(error,result)=>error?reject(new AppError("Image upload failed",400)):resolve(result)).end(req.file.buffer);
 });
 res.status(201).json({success:true,url:result.secure_url});
});
export default router;
