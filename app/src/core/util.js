const $=s=>document.querySelector(s);
const store={get:(k,d)=>{try{return JSON.parse(localStorage.getItem('poe2_'+k))??d}catch{return d}},set:(k,v)=>localStorage.setItem('poe2_'+k,JSON.stringify(v))};
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const pl=(n,a,b,c)=>n%10===1&&n%100!==11?a:n%10>1&&n%10<5&&(n%100<12||n%100>14)?b:c;
const GEM_REQ=[0,0,3,6,10,14,18,22,26,31,36,41,46,52,58,64,66,72,78,84,90]; // уровень камня -> уровень персонажа
