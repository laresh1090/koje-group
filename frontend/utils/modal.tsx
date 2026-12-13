"use client"

import { Modal } from "react-bootstrap";

type ModalProps = {
    show: boolean;
    onHide: () => void;
    children: React.ReactNode;
    size?: "sm" | "lg" | "xl";
    dialogClassName?: string;
    centered?: boolean;
};

export default function ModalComponent({ show, onHide, children, size, dialogClassName, centered }: ModalProps) {
    

    return (    
        <Modal
            show={show}
            onHide={onHide}
            centered={centered}
            dialogClassName={dialogClassName}
            size={size}
            >

                <Modal.Body className="gallery-body">

                    {/* Close */}

                    {/* <button
                        className="gallery-close-btn"
                        onClick={onHide}
                    >
                        <i className="bi bi-x-lg"></i>
                    </button> */}

                    {children}
                    

                </Modal.Body>

            </Modal>
    );
}