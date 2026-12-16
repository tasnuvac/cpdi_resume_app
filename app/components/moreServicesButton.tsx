"use client";

import { useState } from "react";
import MoreServicesModal from "./moreServicesModal";

export default function MoreServicesButton() {
  const [showMoreServices, setShowMoreServices] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setShowMoreServices(true)}
        className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-full bg-[#EDE7FB] px-4 py-2 text-sm font-bold text-[#7C5CDB] transition hover:bg-[#D9D2F0] 2xl:gap-2.5 2xl:px-5 2xl:py-2.5 2xl:text-base"
      >
        🎓 More Services
      </button>

      {showMoreServices && (
        <MoreServicesModal onClose={() => setShowMoreServices(false)} />
      )}
    </>
  );
}