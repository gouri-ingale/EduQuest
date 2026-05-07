document.querySelector(".auth-btn").addEventListener("click", async () => {
  const username = document.getElementById("username").value;
  const password = document.getElementById("password").value;

  const res = await fetch("http://localhost:5000/api/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password })
  });

  const data = await res.json();
  alert(data.message || data.error);

  if (data.message === "Login success") {
    localStorage.setItem("username", username);
    window.location.href = "choose.html"; 
  }
});
