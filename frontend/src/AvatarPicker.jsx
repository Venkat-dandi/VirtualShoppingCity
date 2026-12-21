import React from "react";
import "./avatarPicker.css";

export default function AvatarPicker({appearance, onChange}) {
  return <fieldset className="avatar-picker">
    <legend>Avatar</legend>
    {["boy","girl"].map(choice => <button key={choice} type="button"
      aria-pressed={appearance === choice}
      onClick={event => {
        onChange(choice);
        const menu = event.currentTarget.closest("details");
        if (menu) menu.open = false;
        document.querySelector(".world")?.focus({preventScroll:true});
      }}>
      {choice === "girl" ? "Girl" : "Boy"}
    </button>)}
  </fieldset>;
}
