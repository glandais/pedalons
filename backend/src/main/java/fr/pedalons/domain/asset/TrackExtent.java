package fr.pedalons.domain.asset;

import jakarta.persistence.Column;
import jakarta.persistence.Embeddable;

/**
 * The part of a square map thumbnail its tracks take, margin included, as fractions of its side.
 * Centred in the picture, so two numbers are enough: a client shows it whole in any box up to
 * {@code MapThumbnailRenderer.MAX_RATIO}, with map on every side. Written with the file it
 * describes; null for a thumbnail drawn before version 4.
 */
@Embeddable
public record TrackExtent(
    @Column(name = "track_extent_width") double width,
    @Column(name = "track_extent_height") double height) {}
