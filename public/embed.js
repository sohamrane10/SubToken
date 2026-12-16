(function () {
  var scriptEl = document.currentScript;
  var baseUrl = "";

  if (scriptEl && scriptEl.src) {
    try {
      var parsed = new URL(scriptEl.src);
      baseUrl = parsed.origin;
    } catch {
      baseUrl = "";
    }
  }

  var target =
    document.getElementById("subtoken-widget") ||
    (scriptEl && scriptEl.parentNode);

  if (!target) return;

  var iframe = document.createElement("iframe");
  iframe.src = baseUrl + "/embed";
  iframe.title = "SubToken LLM Cost Calculator";
  iframe.loading = "lazy";
  iframe.style.width = "100%";
  iframe.style.maxWidth = "560px";
  iframe.style.height = "430px";
  iframe.style.border = "1px solid #e4e4e7";
  iframe.style.borderRadius = "12px";
  iframe.style.backgroundColor = "#ffffff";
  iframe.style.display = "block";

  if (target.id === "subtoken-widget") {
    target.innerHTML = "";
    target.appendChild(iframe);
  } else if (scriptEl && scriptEl.parentNode) {
    scriptEl.parentNode.insertBefore(iframe, scriptEl.nextSibling);
  }
})();
