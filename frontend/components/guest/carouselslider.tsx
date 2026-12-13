"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";

import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperClass } from "swiper";
import { Navigation, Thumbs, Autoplay } from "swiper/modules";

import "swiper/css";
import "swiper/css/navigation";
import "swiper/css/thumbs";

import scrollToSection from '@/utils/scrollToSection'

type sliderItems = {
  images : string[]
  content1 : string
  content2 : string
  content3 : string
  btnText : string

}

type sliderProps = {
  items: sliderItems
  /** Id of the section the banner button scrolls to. Defaults to the home page's "arms". */
  targetId?: string
  /** CSS object-position for the slide photos. Portrait product shots need
   *  "center 15%" or so, or the wide crop keeps only the torso and cuts heads off. */
  imagePosition?: string
  /** Makes the banner button a plain link instead (e.g. "#request", which opens the quote modal). */
  ctaHref?: string
}

export default function CarouselSlider({ items, targetId = "arms", imagePosition, ctaHref }:sliderProps) {
  const [thumbsSwiper, setThumbsSwiper] = useState<SwiperClass | null>(null);


  return (
    <section className="ul-banner ul-banner-2">
      {/* Main Slider */}
      <Swiper
        modules={[Navigation, Thumbs, Autoplay]}
        thumbs={{ swiper: thumbsSwiper }}
        navigation={{
          prevEl: ".banner-prev",
          nextEl: ".banner-next",
        }}
        autoplay={{
          delay: 4000,
        }}
        loop
        className="ul-banner-2-slider"
      >
        {items.images.map((image, index) => (
          <SwiperSlide key={index}>
            <div className="ul-banner-2-slide">
              <Image
                src={image}
                alt={`Slide ${index + 1}`}
                fill
                priority={index === 0}
                className="ul-banner-2-slide-bg-img"
                style={imagePosition ? { objectPosition: imagePosition } : undefined}
              />
            </div>
          </SwiperSlide>
        ))}
      </Swiper>

      {/* Fixed Content */}
      <div className="ul-banner-2-fixed-content">
        <div className="row gy-4 align-items-center">
          <div className="col-md-7">
            <div className="ul-banner-txt">
              <div>
                <div className="ul-banner-sub-title ul-section-sub-title">
                  <b>{items.content1}</b>
                </div>

                <h1 className="ul-banner-title">
                  {items.content2}
                </h1>

                <p className="ul-banner-descr">
                  <b>
                    {items.content3}
                  </b>
                </p>

                <div className="ul-banner-btns">
                  {ctaHref ? (
                    <a href={ctaHref} className="ul-btn">
                      <i className="flaticon-fast-forward-double-right-arrows-symbol"></i>
                      {items.btnText}
                    </a>
                  ) : (
                    <button onClick={() => scrollToSection(targetId)} className="ul-btn">
                      <i className="flaticon-fast-forward-double-right-arrows-symbol"></i>
                      {items.btnText}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Navigation + Thumbnail Slider */}
      <div className="ul-banner-2-slider-navigation">
        <button className="banner-prev">
          <Image
            className="img"
            src="/assets/img/left-arrow.svg"
            alt="Previous"
            width={30}
            height={30}
          />
        </button>

        <Swiper
          modules={[Thumbs]}
          watchSlidesProgress
          onSwiper={setThumbsSwiper}
          spaceBetween={10}
          slidesPerView={3}
          centeredSlides
          slideToClickedSlide
          loop
          speed={1000}
          className="ul-banner-2-thumb-slider"
        >
          {items.images.map((image, index) => (
            <SwiperSlide key={index}>
              <div className="thumb-slide">
                <Image                  
                  src={image}
                  alt={`Thumbnail ${index + 1}`}
                  fill
                  className="img"
                />              
              </div>
            </SwiperSlide>
          ))}
        </Swiper>

        <button className="banner-next">
          <Image
            src="/assets/img/right-arrow.svg"
            alt="Next"
            width={30}
            height={30}
          />
        </button>
      </div>
    </section>
  );
}