/* Last script of the test page: waits for async tests and prints the results */
Promise.all(PENDING).then(()=>{document.body.innerHTML='<pre id="out"></pre>';
  document.getElementById('out').textContent='@@'+btoa(encodeURIComponent(JSON.stringify(RESULT)))+'@@'});
