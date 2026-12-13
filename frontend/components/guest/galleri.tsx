"use client"

import ModalComponent from "@/utils/modal";

import Image from "next/image";
import { useState, useEffect } from "react";

type GalleryItems = {
    image: string;
    title: string;
    class: string;
};

type GalleryProps = {
    items: GalleryItems[];
};

export default function Galleri({ items }: GalleryProps) {
    const [show, setShow] = useState(false);

    const [currentImage, setCurrentImage] = useState(0);

    const openModal = (index: number) => {
        setCurrentImage(index);
        setShow(true);
    }

    const closeModal = () => {
        setShow(false);
    }

    const nextImage = () => {
        setCurrentImage((prev) =>
            prev === items.length - 1 ? 0 : prev + 1
        );
    };

    const previousImage = () => {
        setCurrentImage((prev) =>
            prev === 0 ? items.length - 1 : prev - 1
        );
    };
    
        // Keyboard Navigation
    useEffect(() => {

        if (!show) return;

        const handleKeyDown = (e: KeyboardEvent) => {

            if (e.key === "ArrowRight") nextImage();

            if (e.key === "ArrowLeft") previousImage();

            if (e.key === "Escape") closeModal();

        };

        window.addEventListener("keydown", handleKeyDown);

        return () => window.removeEventListener("keydown", handleKeyDown);

    }, [show]);

    return (
        <>
            <div className="row ul-bs-row justify-content-center">

                    {items.map((item, index) => (

                        <div
                            key={index}
                            className={item.class}
                        >

                            <div className={"ul-project" + (index % 4 === 1 || index % 4 === 2 ? " ul-project--sm" : "")} >

                                <div
                                    className="ul-project-img"
                                    onClick={() => openModal(index)}
                                    style={{ cursor: "pointer" }}
                                >

                                    {/* Explicit dimensions rather than `fill`:
                                        the CSS sets a different aspect-ratio on
                                        the img itself at three breakpoints, and
                                        `fill` would override that. These are
                                        intrinsic values for the ratio only. */}
                                    <Image
                                        src={item.image}
                                        className="img-fluid"
                                        alt={item.title}
                                        width={930}
                                        height={480}
                                        sizes="(min-width: 992px) 66vw, 100vw"
                                    />

                                </div>

                                <div className="ul-project-txt">

                                    <h3 className="ul-project-title">
                                        {item.title}
                                    </h3>

                                </div>

                            </div>

                        </div>

                    ))}

                </div>

                <ModalComponent
                    show={show}
                    onHide={closeModal}
                    centered
                    dialogClassName="gallery-modal"
                    size="lg"
                >
                    {/* Previous */}

                    {items.length > 1 && (

                        <button
                            className="gallery-nav-btn gallery-prev"
                            onClick={previousImage}
                        >
                            <i className="bi bi-chevron-left"></i>
                        </button>

                    )}

                    {/* Image */}

                    <div className="gallery-image-wrapper">

                        <img
                            src={items[currentImage].image}
                            className="gallery-image"
                            alt={items[currentImage].title}
                        />

                    </div>

                    {/* Next */}

                    {items.length > 1 && (

                        <button
                            className="gallery-nav-btn gallery-next"
                            onClick={nextImage}
                        >
                            <i className="bi bi-chevron-right"></i>
                        </button>

                    )}

                    {/* Caption */}

                    <div className="gallery-caption">

                        <h4>{items[currentImage].title}</h4>

                        <span>
                            {currentImage + 1} / {items.length}
                        </span>

                    </div>
                </ModalComponent>

            </>
    )
 
}