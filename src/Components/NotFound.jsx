import React from "react";
import { Link } from "react-router-dom";
import PublicLayout, { PageHero } from "./PublicLayout";

function NotFound() {
  return (
    <PublicLayout>
      <PageHero
        eyebrow="404"
        title="This page doesn't exist"
        subtitle="The link may be broken, or the page may have moved."
      >
        <div className="hero-actions">
          <Link to="/dashboard" className="btn btn-primary btn-lg">Go home</Link>
        </div>
      </PageHero>
    </PublicLayout>
  );
}

export default NotFound;
