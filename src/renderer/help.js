(() => {
  const api = window.convertBox;
  const element = (id) => document.getElementById(id);
  const menu = element("help-menu");
  const menuButton = menu.querySelector("summary");
  const feedbackDialog = element("feedback-dialog");
  const form = element("feedback-form");
  const fields = element("feedback-fields");
  const category = element("feedback-category");
  const message = element("feedback-message");
  const submit = element("feedback-submit");
  const cancel = element("feedback-cancel");
  const feedbackStatus = element("feedback-status");
  const helpDialog = element("help-dialog");
  const updateStatus = element("update-status");
  const releaseButton = element("open-release");
  const titles = {
    bug: "不具合報告",
    feedback: "ご意見・ご要望",
    manual: "操作マニュアル",
    update: "アップデートの確認",
    about: "バージョン情報",
    privacy: "プライバシーポリシー"
  };
  let type;
  let ready = false;
  let sending = false;
  let feedbackView = 0;
  let helpView = 0;

  function showStatus(target, text, kind) {
    target.textContent = text;
    target.dataset.type = kind;
    target.hidden = !text;
  }

  function updateForm() {
    category.disabled = message.disabled = sending || !ready;
    cancel.disabled = sending;
    submit.disabled = sending || !ready || !category.value || !message.value.trim();
    submit.textContent = sending ? "送信中…" : "送信";
  }

  async function showFeedback(reportType) {
    const view = ++feedbackView;
    type = reportType;
    ready = false;
    form.reset();
    fields.hidden = submit.hidden = false;
    cancel.textContent = "キャンセル";
    category.replaceChildren(new Option("未選択", "", true, true));
    element("feedback-title").textContent = titles[type];
    for (const id of ["feedback-software", "feedback-version", "feedback-environment"]) element(id).textContent = "";
    showStatus(feedbackStatus, "", "");
    updateForm();
    feedbackDialog.showModal();
    try {
      const info = await api.getHelpInfo();
      if (view !== feedbackView || !feedbackDialog.open) return;
      element("feedback-software").textContent = info.softwareName;
      element("feedback-version").textContent = info.version;
      element("feedback-environment").textContent = info.environment;
      category.append(...info.categories[type].map((name) => new Option(name, name)));
      message.maxLength = info.messageLimit;
      ready = true;
      updateForm();
      category.focus();
    } catch {
      if (view === feedbackView && feedbackDialog.open) {
        showStatus(feedbackStatus, "フォームを開けませんでした。閉じてから開き直してください。", "error");
      }
    }
  }

  const sendErrors = {
    invalid: "入力内容を確認してください。分類と詳細内容は必須です。",
    busy: "別の報告を送信しています。完了してから送信してください。",
    network: "通信が完了しませんでした。接続をご確認のうえ、時間をおいてお試しください。",
    unavailable: "通知サービスで送信を完了できませんでした。時間をおいてお試しください。"
  };

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    const report = { type, category: category.value, message: message.value };
    sending = true;
    updateForm();
    showStatus(feedbackStatus, "送信しています…", "");
    let result;
    try {
      result = await api.sendFeedback(report);
    } catch {
      result = { status: "network" };
    } finally {
      sending = false;
    }
    if (result.status === "sent") {
      ready = false;
      form.reset();
      fields.hidden = submit.hidden = true;
      cancel.textContent = "閉じる";
      showStatus(feedbackStatus, "送信しました。ご協力ありがとうございます。", "success");
      updateForm();
      cancel.focus();
      return;
    }
    if (result.status === "limited") {
      const retry = result.retrySeconds ? `約${result.retrySeconds}秒後に` : "時間をおいて";
      showStatus(feedbackStatus, `送信回数の上限に達しました。${retry}再度お試しください。`, "notice");
    } else {
      showStatus(feedbackStatus, sendErrors[result.status] ?? sendErrors.unavailable, "error");
    }
    updateForm();
    submit.focus();
  });
  category.addEventListener("change", updateForm);
  message.addEventListener("input", updateForm);
  cancel.addEventListener("click", () => feedbackDialog.close());
  element("feedback-privacy").addEventListener("click", () => void showHelp("privacy"));
  feedbackDialog.addEventListener("cancel", (event) => {
    if (sending) event.preventDefault();
  });

  async function showHelp(section) {
    const view = ++helpView;
    element("help-title").textContent = titles[section];
    for (const name of ["manual", "update", "about", "privacy"]) element(`help-${name}`).hidden = name !== section;
    releaseButton.hidden = section !== "update";
    releaseButton.disabled = false;
    helpDialog.showModal();
    if (section === "manual") return;

    const isCurrent = () => view === helpView && helpDialog.open;
    if (section === "privacy") {
      const policy = element("privacy-text");
      policy.textContent = "読み込み中…";
      try {
        const text = await api.getPrivacy();
        if (isCurrent()) policy.textContent = text;
      } catch {
        if (isCurrent()) policy.textContent = "プライバシーポリシーを読み込めませんでした。";
      }
    } else if (section === "update") {
      showStatus(updateStatus, "ConvertBox の最新バージョンを確認しています…", "");
      try {
        const [version, release] = await Promise.all([api.getAppVersion(), api.checkRelease()]);
        if (!isCurrent()) return;
        const current = `使用中のバージョン ${version}。`;
        if (release.status === "update") {
          showStatus(updateStatus, `${current} 最新版 ${release.version} を利用できます。`, "notice");
        } else if (release.status === "current") {
          showStatus(updateStatus, `${current} 更新はありません（公開版 ${release.version}）。`, "success");
        } else {
          showStatus(updateStatus, `${current} 最新版を確認できませんでした。`, "error");
        }
      } catch {
        if (isCurrent()) showStatus(updateStatus, "最新版を確認できませんでした。", "error");
      }
    } else {
      const version = element("about-version");
      const notices = element("about-notices");
      showStatus(element("support-status"), "", "");
      version.textContent = "ConvertBox";
      notices.textContent = "読み込み中…";
      const [appVersion, license] = await Promise.allSettled([api.getAppVersion(), api.getNotices()]);
      if (!isCurrent()) return;
      if (appVersion.status === "fulfilled") version.textContent = `ConvertBox ${appVersion.value}`;
      notices.textContent = license.status === "fulfilled" ? license.value : "ライセンス情報を読み込めませんでした。";
    }
  }

  releaseButton.addEventListener("click", async () => {
    const view = helpView;
    releaseButton.disabled = true;
    try {
      await api.openRelease();
    } catch {
      if (view === helpView && helpDialog.open) {
        showStatus(updateStatus, "既定のブラウザーで配布ページを開けませんでした。", "error");
      }
    } finally {
      if (view === helpView) releaseButton.disabled = false;
    }
  });
  element("open-support").addEventListener("click", async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await api.openSupport();
    } catch {
      showStatus(element("support-status"), "サポートページを開けませんでした。", "error");
    } finally {
      button.disabled = false;
    }
  });
  menu.querySelectorAll("[data-help]").forEach((button) => button.addEventListener("click", () => {
    const section = button.dataset.help;
    menu.open = false;
    menuButton.focus();
    if (section === "bug" || section === "feedback") void showFeedback(section);
    else void showHelp(section);
  }));
  document.addEventListener("click", (event) => {
    if (menu.open && !menu.contains(event.target)) menu.open = false;
  });
  menu.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menu.open) {
      event.preventDefault();
      menu.open = false;
      menuButton.focus();
    }
  });
})();
