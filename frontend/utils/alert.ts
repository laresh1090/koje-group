import Swal from "sweetalert2";

// Koje brand primary (matches --ul-primary in globals.css)
const BRAND = "#5B2C8F";

/**
 * Success popup, styled to the Koje theme. Used for the newsletter
 * subscribe and event-registration success states.
 */
export function successAlert(title: string, text?: string) {
  return Swal.fire({
    icon: "success",
    title,
    text,
    confirmButtonText: "Great!",
    confirmButtonColor: BRAND,
    heightAuto: false,
  });
}

/**
 * Lightweight toast in the top-right corner. Good for the footer
 * newsletter form where a full modal would be heavy.
 */
export function successToast(title: string) {
  return Swal.fire({
    toast: true,
    position: "top-end",
    icon: "success",
    title,
    showConfirmButton: false,
    timer: 3500,
    timerProgressBar: true,
    heightAuto: false,
  });
}

export function errorAlert(title: string, text?: string) {
  return Swal.fire({
    icon: "error",
    title,
    text,
    confirmButtonText: "OK",
    confirmButtonColor: BRAND,
    heightAuto: false,
  });
}
