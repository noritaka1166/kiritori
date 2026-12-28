export const maskLabels = {
  email: "メールアドレス",
  phone: "電話番号（日本）",
  card: "カード番号候補",
  ipv4: "IPv4アドレス",
  password: "パスワード欄"
};

export function maskSettings(settings = {}) {
  return {
    types: Object.keys(maskLabels).filter(key => !Array.isArray(settings.types) || settings.types.includes(key)),
    rules: Array.isArray(settings.rules) ? settings.rules.map(rule => ({ ...rule })) : []
  };
}

export function hasMaskTargets(settings) {
  return settings.types.length > 0 || settings.rules.some(rule => rule.enabled);
}

// These patterns run on the page thread. Reject backreferences and repeated groups.
export function patternError(source) {
  if (!source || source.length > 200) return "正規表現は1〜200文字で入力してください。";
  try {
    const re = new RegExp(source, "u");
    if (re.test("")) return "空文字に一致する正規表現は使えません。";
  } catch {
    return "正規表現の構文を確認してください。";
  }
  const structure = patternStructure(source);
  if (/\\(?:[1-9]|k<)|\)[+*?{]/u.test(structure)) return "後方参照やグループの繰り返しは使えません。";
  return "";
}

// Skip character classes and escaped literals while retaining backreferences.
function patternStructure(source) {
  let structure = "";
  let inClass = false;
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (char === "\\") {
      const escaped = source[++i];
      if (!inClass) structure += escaped === "\\" ? "_" : char + escaped;
    } else if (inClass) {
      inClass = char !== "]";
    } else if (char === "[") {
      inClass = true;
      structure += "_";
    } else {
      structure += char;
    }
  }
  return structure;
}
