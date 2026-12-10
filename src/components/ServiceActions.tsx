import { email, whatsapp } from '../data/site'

export function ServiceActions({ form }: { form: string }) {
  return (
    <div className="service-actions" aria-label="Contacter VISASGOV1">
      <a className="button button-gold" href={whatsapp()}>
        CONTACTER VISASGOV1 SUR WHATSAPP
      </a>
      <a className="button button-outline" href={form}>
        REMPLIR LE FORMULAIRE
      </a>
    </div>
  )
}

export function PaymentTerms() {
  return (
    <div className="payment-terms">
      <h3>CONDITIONS DE COMMANDE ET DE PAIEMENT</h3>
      <p>Tout paiement s'effectue uniquement après les étapes suivantes :</p>
      <ol>
        <li>Remplissage et envoi du formulaire par le client.</li>
        <li>Réception et traitement de la demande par VISASGOV1.</li>
        <li>Prise de contact entre VISASGOV1 et le client via WhatsApp.</li>
        <li>Étude du besoin et transmission du devis correspondant.</li>
        <li>
          Communication par VISASGOV1 des moyens et modalités de paiement.
        </li>
      </ol>
      <p>
        Le client peut alors procéder au paiement selon les instructions reçues.
      </p>
      <p>
        Après confirmation du paiement, le reçu de paiement ainsi que les
        documents demandés seront établis et transmis au client selon la
        prestation choisie.
      </p>
    </div>
  )
}

export type Transmission = 'email' | 'whatsapp'
export type Receipt = {
  reference: string
  emailed: boolean
  subject: string
  message: string
}

export function TransmissionLinks({
  receipt,
  channel,
  number,
}: {
  receipt: Receipt
  channel: Transmission
  number?: string
}) {
  const { reference, emailed, subject, message } = receipt
  const longMessage = encodeURIComponent(message).length > 7000
  const messageInLink = longMessage
    ? `Demande VISASGOV1 · ${reference}`
    : message
  return (
    <div className="submission-receipt">
      <p role="status">
        Votre demande est enregistrée. Référence : <strong>{reference}</strong>.
      </p>
      {emailed && (
        <p>Le serveur de messagerie a accepté l’e-mail destiné à VISASGOV1.</p>
      )}
      {channel === 'whatsapp' && (
        <p>
          Ouvrez WhatsApp puis appuyez sur Envoyer pour transmettre le message
          prérempli.
        </p>
      )}
      {channel === 'email' && !emailed && (
        <p>
          L’envoi automatique n’a pas abouti. Vous pouvez transmettre la demande
          depuis votre messagerie.
        </p>
      )}
      {longMessage && (
        <p>
          Le récapitulatif est trop long pour le lien. Pour le transmettre en
          entier, copiez-le ci-dessous et collez-le dans votre message. Le
          dossier complet reste enregistré.
        </p>
      )}
      <div className="service-actions">
        <a
          className="button button-gold"
          href={whatsapp(messageInLink, number)}
          target="_blank"
          rel="noopener noreferrer"
        >
          Ouvrir WhatsApp
        </a>
        {!emailed && (
          <a
            className="button button-outline"
            href={`mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(messageInLink)}`}
          >
            Ouvrir ma messagerie
          </a>
        )}
      </div>
      <details>
        <summary>Afficher ou copier le récapitulatif</summary>
        <textarea
          readOnly
          aria-label="Récapitulatif enregistré"
          rows={7}
          value={message}
        />
      </details>
    </div>
  )
}
