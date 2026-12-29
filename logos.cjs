
const logos=Object.values(require('simple-icons')).filter(x=>/^(google(ads|analytics|tagmanager|searchconsole|gemini|drive|chrome|maps|sheets|cloud|marketingplatform|adsense)?|meta|facebook|instagram|whatsapp|tiktok|shopify|woocommerce|semrush|claude|figma|canva|notion|n8n|zapier|mailchimp|hubspot|youtube|pinterest|x|threads|wordpress|reddit|stripe|slack|discord|telegram|snapchat|perplexity|apple|spotify)$/.test(x.slug)).map(x=>[x.title,x.hex,x.path])
require('fs').writeFileSync('ui/logos.js','const logos='+JSON.stringify(logos))


const source=require('@iconify-json/logos/icons.json')
for(const s of ['LinkedIn','OpenAI','Canva','WooCommerce','Google Search Console','Google Tag Manager','Google Marketing Platform'])if(!logos.find(l=>l[0]===s))logos.push([s])
for(const l of logos){
 let key=l[0].toLowerCase().replaceAll(' ','-')
 let data=source.icons[key+'-icon']||source.icons[key]
 if(data&&(!l[2]||(data.width||256)/(data.height||256)<1.8))l[3]=`<svg xmlns="http://www.w3.org/2000/svg" width="960" height="960" viewBox="0 0 ${data.width||256} ${data.height||256}">${data.body}</svg>`
}
const out=logos.filter(l=>l[2]||l[3])
require('fs').writeFileSync('ui/logos.js','const logos='+JSON.stringify(out))
console.log(out.map(l=>l[0]))

