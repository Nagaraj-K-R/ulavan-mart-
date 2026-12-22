"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef } from "react";
import "./audience.css";

export default function AudienceSection() {
  const root = useRef(null);
  useEffect(() => {
    if (!root.current) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("audience-seen");
          observer.unobserve(entry.target);
        }
      }
    }, { threshold: 0.12 });
    const heading = root.current.querySelector(".audience-heading");
    if (heading) observer.observe(heading);
    root.current.querySelectorAll(".audience-row").forEach(row => observer.observe(row));
    return () => observer.disconnect();
  }, []);
  const cards = [
    { number:"01", title:"Farmers & Sellers", categoryBadge:"Producers & FPOs", description:"For farmers, growers and producer groups who want to introduce their harvest to interested buyers.", details:["Create a seller profile and submit verification details", "Add product photos, quantities and listing information", "Approved listings can receive buyer enquiries"], image:"/images/photographs/farmer-full-supplied.png", alt:"Farmer surrounded by vegetable baskets extending outside a circular frame", suppliedFrame:true, actionText:"Connect as Seller", link:"/register?role=SELLER" },
    { number:"02", title:"Buyers & Traders", categoryBadge:"Commercial Buyers", description:"For individual buyers, retailers and traders looking for produce and dependable supplier connections.", details:["Browse agricultural categories after access approval", "Review supplier profiles and product information", "Ask sellers about quantity, quality and availability"], image:"/images/photographs/commercial-buyers-supplied.png", alt:"Agricultural processing, market and produce transport illustration", suppliedFrame:true, actionText:"Connect as Buyer", link:"/register?role=BUYER" },
    { number:"03", title:"Manufacturers & Processors", categoryBadge:"Agro Industries", description:"For food processors and manufacturers sourcing produce or ingredients for their operations.", details:["Discover raw materials and agricultural ingredients", "Discuss specifications and volumes with suppliers", "Add a seller role to showcase your own products"], image:"/images/photographs/agro-factory-supplied.png", alt:"Tomato processing factory with workers, conveyor belts and packed products", cleanCircle:true, actionText:"Explore Sourcing", link:"/register?role=BUYER" },
    { number:"04", title:"Wholesalers & Businesses", categoryBadge:"Bulk Distribution", description:"For wholesalers, distributors and businesses connecting with agricultural suppliers and customers.", details:["Explore produce for wholesale business needs", "Contact suppliers about bulk availability", "Buy, sell or do both using the same account"], image:"/images/photographs/bulk-people-supplied.jpg", alt:"Wholesale distribution hub with people using a tablet and laptop outside the circular frame", suppliedFrame:true, embeddedCaption:true, actionText:"Build Relationships", link:"/register?role=BOTH" },
  ];
  return (
    <section ref={root} id="who-its-for" className="audience-section" aria-labelledby="audience-heading">
      <div className="audience-wrap">
        <div className="audience-heading"><h2 id="audience-heading">Connecting Every Part of Agriculture</h2><p>Whether you grow, buy, process or distribute — find your place in the marketplace.</p></div>
        <div className="audience-rows">
          {cards.map((card, index) => <article key={card.number} className={`audience-row ${index % 2 ? "audience-reverse" : ""}`}>
            <div className={`audience-copy tone-card ${index % 2 ? "tone-green" : "tone-white"}`}>
              <span className="audience-category">{card.number} / {card.categoryBadge}</span>
              <h3>{card.title}</h3><p>{card.description}</p>
              <ul className="audience-details" aria-label={`${card.title} features`}>{card.details.map(detail => <li key={detail}><span aria-hidden="true">✓</span><span>{detail}</span></li>)}</ul>
              <Link href={card.link} className="audience-action">{card.actionText}<span aria-hidden="true">↗</span></Link>
            </div>
            <div className={`audience-art ${card.suppliedFrame ? "audience-supplied-art" : ""}${card.cleanCircle ? " audience-clean-art" : ""}`}>
              {!card.suppliedFrame && !card.cleanCircle && <div className="audience-orbit" aria-hidden="true" />}
              <div className={card.suppliedFrame ? "audience-supplied-image" : card.cleanCircle ? "audience-circle audience-circle-clean" : "audience-circle"}><Image src={card.image} alt={card.alt} fill style={{objectPosition:card.imagePosition || "center"}} sizes="(max-width: 600px) 80vw, (max-width: 1023px) 45vw, 440px" className={card.suppliedFrame ? "object-contain" : "object-cover"} /></div>
              <span className={`audience-photo-caption${card.embeddedCaption ? " audience-photo-caption-mob" : ""}`}>{card.categoryBadge}</span>
            </div>
          </article>)}
        </div>
      </div>
    </section>
  );
}
