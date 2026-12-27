const form = document.getElementById("contactForm");
const toast = document.getElementById("toast");
const submit = document.getElementById("btn");
let timer;
function notify(message) {
  clearTimeout(timer);
  toast.textContent = message;
  toast.classList.add("show");
  timer = setTimeout(() => toast.classList.remove("show"), 3000);
}
form.addEventListener("submit", async event => {
  event.preventDefault();
  if (submit.disabled) return;
  submit.disabled = true;
  try {
    const response = await fetch(form.action, {
      method: "POST", body: new FormData(form), headers: { Accept: "application/json" }
    });
    if (response.ok) {
      form.reset();
      notify("Message sent successfully ✔");
    } else {
      notify("Error sending message ❌");
    }
  } catch {
    notify("Network error ❌");
  } finally {
    submit.disabled = false;
  }
});
