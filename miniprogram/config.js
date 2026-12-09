// Fill these in after creating the cloud environment (see README).
module.exports={
  // Leave as is to use the env selected in DevTools.
  env:'YOUR_CLOUD_ENV_ID',
  // Optional. Leave as is and the `assets` cloud function uploads the fish images to storage on first use.
  // Or set a cloud:// folder you uploaded cloudfunctions/assets/fish/*.webp to, ending with '/'.
  assetBase:'YOUR_ASSET_BASE',
  // Subscription message template for the Sunday 18:00 PK reminder (same id as cloudfunctions/api/remind.config.js).
  remindTmplId:'YOUR_REMIND_TEMPLATE_ID',
};
