// Fill these in after creating the cloud environment (see README).
module.exports={
  // Dedicated CloudBase environment for Cyber Channa.
  env:'cloud1-d8g4ff0e1c02a82fa',
  // Optional. Leave as is and the `assets` cloud function uploads the fish images to storage on first use.
  // Or set a cloud:// folder you uploaded cloudfunctions/assets/fish/*.webp to, ending with '/'.
  assetBase:'YOUR_ASSET_BASE',
  // Subscription message template for the Sunday 18:00 PK reminder (same id as cloudfunctions/reminder/remind.config.js).
  remindTmplId:'-TvRlCBPuGMSSez2zHD8QsyyNzimFCji1X1xwP8--Dw',
};
