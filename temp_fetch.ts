fetch('https://assets.slater.app/slater/16759/45776.js?v=65097').then(res=>res.text()).then(t => {
   console.log("has Jesko:", t.toLowerCase().includes("jesko")); 
   console.log("Snippet:", t.substring(0, 100));
});
