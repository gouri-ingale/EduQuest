document.querySelector(".auth-btn").addEventListener("click", async () => {
    const name = document.getElementById("name").value;
    const username = document.getElementById("username").value;
    const password = document.getElementById("password").value;

    const res = await fetch("http://localhost:5000/api/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, username, password })
    });

    const data = await res.json();
    alert(data.message || data.error);

    if (data.message === "Signup successful") {
        window.location.href = "login.html";
    }
});
