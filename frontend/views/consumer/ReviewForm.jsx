import React, { useEffect, useRef, useState } from "react";
import { ImagePlus, Star, X } from "lucide-react";
import { Field } from "../../components/ui";
import { MAX_REVIEW_PHOTOS, validateConsumerReviewPhoto } from "../../services/reviews";
import { fetchConsumerPurchaseIntents } from "../../services/consumerPurchaseIntents";

export default function ReviewForm({ intencaoId, onPublish, onCancel, useRealApi = false }) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [photos, setPhotos] = useState([]);
  const [intent, setIntent] = useState(null);
  const [eligibility, setEligibility] = useState(useRealApi ? null : { elegivel: true });
  const inputRef = useRef(null);
  const photosRef = useRef([]);

  useEffect(() => {
    if (!useRealApi) return undefined;
    let active = true;
    fetchConsumerPurchaseIntents()
      .then((items) => {
        const selected = items.find((item) => item.id === intencaoId);
        if (!active) return;
        setIntent(selected || null);
        const eligibleStatus = selected?.status === "compra_confirmada" || (selected?.status === "compra_nao_reconhecida" && selected?.contestacao?.status === "aprovada");
        setEligibility({ elegivel: Boolean(selected && eligibleStatus && !selected.avaliacao_id), ja_avaliou: Boolean(selected?.avaliacao_id) });
      })
      .catch((requestError) => active && setError(requestError.message))
    return () => { active = false; };
  }, [intencaoId, useRealApi]);

  useEffect(() => { photosRef.current = photos; }, [photos]);
  useEffect(() => () => photosRef.current.forEach((item) => URL.revokeObjectURL(item.preview)), []);

  function addPhotos(files) {
    try {
      const selected = Array.from(files || []);
      if (photos.length + selected.length > MAX_REVIEW_PHOTOS) throw new Error("Cada avaliação pode ter no máximo 3 fotos.");
      selected.forEach((file, index) => validateConsumerReviewPhoto(file, photos.length + index));
      setPhotos((current) => [...current, ...selected.map((file) => ({ file, preview: URL.createObjectURL(file) }))]);
      setError("");
    } catch (photoError) { setError(photoError.message); }
    if (inputRef.current) inputRef.current.value = "";
  }

  function removePhoto(index) {
    setPhotos((current) => current.filter((item, itemIndex) => {
      if (itemIndex === index) URL.revokeObjectURL(item.preview);
      return itemIndex !== index;
    }));
  }

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    setError("");
    setSubmitting(true);

    try {
      if (!eligibility?.elegivel) throw new Error(eligibility?.ja_avaliou ? "Você já avaliou esta loja." : "É necessária uma compra validada para avaliar esta loja.");
      await onPublish({ rating, comment, photos: photos.map((item) => item.file), store: intent?.loja });
    } catch (publicationError) {
      setError(publicationError.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="consumer-page">
      <button className="back-link" type="button" onClick={onCancel}>
        ← Voltar à loja
      </button>

      <div className="page-title">
        <span className="eyebrow muted">MINHA CONTA</span>
        <h1>Avaliar loja</h1>
        <p>Compartilhe como foi sua experiência nesta compra.</p>
      </div>

      <form className="review-form panel" onSubmit={handleSubmit}>
        <div className="review-form-store">
          <span className="eyebrow muted">LOJA</span>
          <h2>{intent?.loja?.nome || "Carregando loja..."}</h2>
          {intent?.produto?.titulo && <p>Produto: {intent.produto.titulo}</p>}
          {intent?.codigo && <small>Compra {intent.codigo}</small>}
        </div>

        <fieldset className="review-rating-field">
          <legend>Como foi sua experiência?</legend>
          <div className="review-rating-options">
            {[1, 2, 3, 4, 5].map((value) => (
              <button
                key={value}
                type="button"
                className={value <= rating ? "selected" : ""}
                aria-label={`${value} ${value === 1 ? "estrela" : "estrelas"}`}
                aria-pressed={rating === value}
                onClick={() => setRating(value)}
              >
                <Star size={32} fill={value <= rating ? "currentColor" : "none"} />
              </button>
            ))}
          </div>
          <span className="review-rating-status" aria-live="polite">
            {rating ? `${rating} de 5 estrelas` : "Nenhuma nota selecionada"}
          </span>
        </fieldset>

        <Field label="Sua avaliação">
          <textarea
            value={comment}
            onChange={(event) => setComment(event.target.value)}
            placeholder="Escreva sobre sua experiência com a loja..."
            required
          />
        </Field>

        <div className="review-photo-picker">
          <strong>Fotos da avaliação</strong>
          <p>Adicione até 3 fotos. JPG, PNG ou WebP · até 5 MB por arquivo.</p>
          <input ref={inputRef} id="review-photos" className="visually-hidden" type="file" multiple accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp" onChange={(event) => addPhotos(event.target.files)} />
          {photos.length < MAX_REVIEW_PHOTOS && (
            <label className="review-photo-add" htmlFor="review-photos"><ImagePlus size={22} /> Adicionar foto</label>
          )}
          <small>Fotos adicionadas: {photos.length} de {MAX_REVIEW_PHOTOS}</small>
          <div className="review-photo-previews">
            {photos.map((item, index) => (
              <div className="review-photo-preview" key={`${item.file.name}-${index}`}>
                <img src={item.preview} alt={`Prévia de ${item.file.name}`} />
                <span title={item.file.name}>{item.file.name}</span>
                <button type="button" aria-label={`Remover ${item.file.name}`} onClick={() => removePhoto(index)}><X size={16} /></button>
              </div>
            ))}
          </div>
        </div>

        {error && <p className="error" role="alert">{error}</p>}

        <div className="review-form-actions">
          <button className="outline" type="button" onClick={onCancel} disabled={submitting}>
            Cancelar
          </button>
          <button className="primary" type="submit" disabled={submitting || eligibility === null || !eligibility?.elegivel}>
            {submitting ? "Publicando..." : "Publicar avaliação"}
          </button>
        </div>
      </form>
    </section>
  );
}
