
(()=>{
 const scenes=[["coast", "Crescent Coast \u00b7 Golden hour", "assets/tour-coast.svg"], ["rain", "Crescent Quarter \u00b7 Passing rain", "assets/tour-1.webp"], ["midnight", "Harbor District \u00b7 Midnight", "assets/tour-2.webp"], ["desert", "Redstone Run \u00b7 Last light", "assets/tour-desert.svg"], ["forest", "Pine Ridge \u00b7 Blue hour", "assets/tour-forest.svg"]], cars=["assets/tour-3.webp", "assets/tour-4.webp"];
 let i=Math.floor(Math.random()*scenes.length);
 try{const key='redline.lastIntro',last=sessionStorage.getItem(key);
 if(last!==null&&Number(last)===i)i=(i+1+Math.floor(Math.random()*(scenes.length-1)))%scenes.length;
 sessionStorage.setItem(key,String(i));}catch{}
 const [theme,title,image]=scenes[i],load=document.getElementById('load');
 load.dataset.film=theme;
 load.style.setProperty('--route','url('+image+')');
 document.getElementById('routeCaption').textContent=title;
 document.getElementById('routeCar').src=cars[i===0?0:1];
})();
