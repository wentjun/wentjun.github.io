import styles from './home.module.css';

export function Contact() {
  return (
    <a
      className={styles.contact}
      href="mailto:wentjun289@hotmail.com"
      aria-label="Write to me by email"
      data-umami-event="contact_click"
      data-umami-event-destination="email"
    >
      Write to me
    </a>
  );
}
